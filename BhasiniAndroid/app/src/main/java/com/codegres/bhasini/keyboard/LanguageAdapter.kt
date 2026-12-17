package com.codegres.bhasini.keyboard

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import com.codegres.bhasini.databinding.LanguageTileBinding
import com.codegres.bhasini.engine.IndicLanguage
import com.codegres.bhasini.engine.LanguageCatalog

class LanguageAdapter(private val onChosen: (IndicLanguage) -> Unit) : RecyclerView.Adapter<LanguageAdapter.Holder>() {
    class Holder(val binding: LanguageTileBinding) : RecyclerView.ViewHolder(binding.root)

    var selected: IndicLanguage? = null
        set(value) {
            field = value
            @Suppress("NotifyDataSetChanged")
            notifyDataSetChanged()
        }

    override fun getItemCount() = LanguageCatalog.all.size

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(LanguageTileBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val language = LanguageCatalog.all[position]
        holder.binding.nativeName.text = language.nativeName
        holder.binding.name.text = language.name
        holder.binding.root.isActivated = language === selected
        holder.binding.root.setOnClickListener { onChosen(language) }
    }
}
